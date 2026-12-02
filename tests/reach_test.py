# 只跳得上一階：碗放在太高的框上，牠不會上去，只在底下跳幾下；搆得到的那一層才跳上去，而且跳的過程每一幀都順（不瞬移、不抖）
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
H = 600
def page(bars):
    divs = ''.join(f'<div style="position:absolute;left:120px;top:{t}px;width:680px;height:34px;background:#4f8fc4"></div>' for t in bars)
    return f'<!doctype html><meta charset=utf-8><body style="margin:0;background:#fff;height:100vh;overflow:hidden">{divs}</body>'
def setup(sw, pet, age='adult'):
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,size:'m'}})")
    sw.evaluate(f"(()=>{{const S=WEBPET_STATE,s=S.fresh();s.owned.{pet}=S.newPet('{pet}','{age}');s.active='{pet}';s.checkin.last=S.today();const n=s.owned.{pet}.needs;n.energy=100;n.hunger=20;s.poopDue=Date.now()+9e6;s.inv.corn=9;s.inv.meat=9;s.inv.carrot=9;s._w='t';return chrome.storage.local.set({{webpet_state:s}})}})()")
FEED = "chrome.tabs.query({}).then(ts=>Promise.all(ts.map(t=>chrome.tabs.sendMessage(t.id,{type:'care',action:'feed'}).catch(()=>0))))"
# 在頁面裡每一幀記下寵物的位置
REC = """(ms)=>new Promise(res=>{const h=document.querySelector('body > div:last-child');const out=[];const t0=performance.now();
 (function f(){const v=h.dataset.state.split(' ');const [x,y]=v[v.length-1].split(',').map(Number);out.push([v[1],x,y,(h.dataset.say||'')]);
 if(performance.now()-t0<ms)requestAnimationFrame(f);else res(out);})();})"""
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1000, "height": H})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    def trial(name, pet, age, bars, food_bar, ms=9000, shot=None):
        setup(sw, pet, age)
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.route("http://127.0.0.1:8794/r.html", lambda r: r.fulfill(body=page(bars), content_type="text/html"))
        pg.goto("http://127.0.0.1:8794/r.html"); pg.wait_for_timeout(1800)
        sw.evaluate(FEED); pg.wait_for_timeout(300)
        pg.mouse.click(620, bars[food_bar] - 8)
        rec = pg.evaluate(REC, ms)
        if shot: pg.screenshot(path=shot)
        pg.close()
        ys = [r[2] for r in rec]; top = min(ys)
        # 平順：相鄰兩幀腳底移動不超過 18px；騰空時不會上下來回抖
        big = max(abs(ys[i + 1] - ys[i]) for i in range(len(ys) - 1))
        flips = sum(1 for i in range(1, len(ys) - 1) if (ys[i] - ys[i - 1]) * (ys[i + 1] - ys[i]) < 0 and abs(ys[i] - ys[i - 1]) > 1.5 and abs(ys[i + 1] - ys[i]) > 1.5)
        says = sorted({r[3] for r in rec if r[3]})
        anims = sorted({r[0] for r in rec})
        print(f'{name:28s} highest {top:6.1f}  biggest step {big:5.1f}  flips {flips}  says {says}  anims {anims}')
        return top, big, flips, says, rec
    # 1) 小雞：碗在地上方 80px 的框上，太高 → 不上去，在底下跳，說搆不到
    top, big, flips, says, _ = trial('chick, bowl too high', 'hen', 'baby', [H - 80], 0, shot='out/reach_chick.png')
    if top < H - 60: errs.append('chick got onto a bar it cannot reach')
    if not any('搆不到' in s for s in says): errs.append('chick did not say it cannot reach')
    if big > 18: errs.append(f'chick hop not smooth ({big:.1f}px in one frame)')
    # 2) 柴犬：碗在低的那層（100px，牠跳得到）→ 跳上去吃，過程平順
    top, big, flips, says, rec = trial('shiba, bowl on low bar', 'shiba', 'adult', [H - 100, H - 190], 0, shot='out/reach_shiba.png')
    eat = [r[2] for r in rec if r[0] == 'eat']
    if not eat or abs(eat[-1] - (H - 100)) > 4: errs.append(f'shiba did not eat on the low bar ({eat[-1:] })')
    if top < H - 150: errs.append(f'shiba jump arc far too high ({top:.0f})')
    if big > 18: errs.append(f'shiba jump not smooth ({big:.1f}px in one frame)')
    if flips > 2: errs.append(f'shiba jump jittered ({flips} flips)')
    # 3) 柴犬在地上，碗在高的那層（190px，比跳得到的高）→ 不上去
    top, big, flips, says, _ = trial('shiba, bowl on high bar', 'shiba', 'adult', [H - 100, H - 190], 1)
    if top < H - 170: errs.append('shiba jumped two levels at once')
    if not any('搆不到' in s for s in says): errs.append('shiba did not say it cannot reach')
    # 4) 矮的台階（離地 50px，大約柴犬身高的四分之三）：也算一階，跳上去吃
    top, big, flips, says, rec = trial('shiba, bowl on a low step', 'shiba', 'adult', [H - 50], 0)
    eat = [r[2] for r in rec if r[0] == 'eat']
    if not eat or abs(eat[-1] - (H - 50)) > 4: errs.append(f'shiba did not use the low step ({eat[-1:]})')
    print(errs)
