# 聊天網站：底部固定輸入框（裡面有工具列）、訊息卡片、頁面自己往上捲、來回換分頁
# 檢查：不會停在半空中、不會被帶到畫面最上面、輸入框很高時不會站進框裡的工具列
import os, tempfile, time
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
H = 520
ST = "document.querySelector('body > div:last-child')?.dataset.state || ''"
def page(box_h):
    cards = ''.join(f'<div style="margin:18px 0 18px {60 + (i % 3) * 120}px;width:{360 + (i % 2) * 120}px;height:{70 + (i % 4) * 20}px;border:1px solid #ccd;border-radius:12px;background:#fff"></div>' for i in range(40))
    return f"""<!doctype html><meta charset=utf-8><body style="margin:0;background:#f5f5f0;font:14px sans-serif">
<div style="padding:20px 0 260px">{cards}</div>
<div style="position:fixed;left:0;right:0;bottom:0;padding:10px 0 16px;background:transparent">
 <div class="box" style="margin:0 auto;width:640px;height:{box_h}px;background:#fff;border:1px solid #ccc;border-radius:16px;position:relative">
  <div class="tools" style="position:absolute;left:10px;right:10px;bottom:8px;height:34px;display:flex;gap:6px">
   <div style="width:200px;height:34px;background:#eee;border-radius:8px"></div><div style="width:200px;height:34px;background:#eee;border-radius:8px"></div></div></div></div>
<script>let dir=1;setInterval(()=>{{window.scrollBy(0,dir*90);if(window.scrollY>2600)dir=-1;if(window.scrollY<10)dir=1;}},700);</script></body>"""
UP = "chrome.tabs.query({active:true}).then(([t])=>chrome.tabs.sendMessage(t.id,{type:'up'}).catch(()=>0))"
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1000, "height": H})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    for pet, age, box_h in [x for x in (('hen', 'baby', 110), ('shiba', 'adult', 110), ('cat_grey', 'adult', 110), ('shiba', 'adult', 260)) if not os.environ.get('ONE') or x[0] == os.environ['ONE']]:
        sw.evaluate(f"(()=>{{const S=WEBPET_STATE,s=S.fresh();s.owned.{pet}=S.newPet('{pet}','{age}');s.active='{pet}';s.checkin.last=S.today();const n=s.owned.{pet}.needs;n.energy=100;n.hunger=100;s.poopDue=Date.now()+9e6;s._w='t';return chrome.storage.local.set({{webpet_state:s}})}})()")
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.route("http://127.0.0.1:8794/chat.html", (lambda body: (lambda r: r.fulfill(body=body, content_type="text/html")))(page(box_h)))
        pg.goto("http://127.0.0.1:8794/chat.html"); pg.wait_for_timeout(1500)
        other = ctx.new_page(); other.goto("about:blank"); pg.bring_to_front(); pg.wait_for_timeout(300)
        bar = sw.evaluate("chrome.tabs.query({active:true}).then(([t])=>chrome.tabs.sendMessage(t.id,{type:'bar'}))"); print('bar', bar)
        if box_h < 200 and not (bar and abs(bar['top'] - (H - 16 - box_h - 2)) < 4): errs.append(f'{pet}/{box_h}: bottom box not detected {bar}')
        if box_h > 200 and bar: errs.append(f'{pet}/{box_h}: tall box (or its toolbar) used as the floor {bar}')
        tools_top = H - 16 - 8 - 34
        samples, t0, stuck, high, inside = [], time.time(), 0, 0, 0
        last = None; same_since = None
        while time.time() - t0 < 24:
            k = len(samples)
            if k % 25 == 5: sw.evaluate(UP)
            if k % 60 == 30:   # 換到別的分頁 2 秒再回來
                other.bring_to_front(); other.wait_for_timeout(2000); pg.bring_to_front()
            s = pg.evaluate(ST)
            if not s: pg.wait_for_timeout(100); continue
            mode, anim, xy = s.split()[0], s.split()[1], s.split()[-1]; x, y = map(float, xy.split(','))
            samples.append((mode, anim, x, y))
            if y < 70 and mode != 'held': high += 1
            if box_h > 200 and abs(y - tools_top) < 3 and 180 < x < 820: inside += 1
            key = (round(x), round(y), anim)
            if key == last and mode == 'free' and anim in ('jumpup', 'jumpdown', 'walk', 'run') and y < H - 3:
                same_since = same_since or time.time()
                if time.time() - same_since > 1.5: stuck += 1; same_since = None
            elif key != last: same_since = None
            last = key
            pg.wait_for_timeout(100)
        pg.screenshot(path=f'out/chat_{pet}_{box_h}.png')
        print('   x range', round(min(s[2] for s in samples)), round(max(s[2] for s in samples)), sorted({s[1] for s in samples}))
        print(f'{pet:9s} box {box_h}  samples {len(samples)}  stuck {stuck}  near-top {high}  inside-box {inside}  lowest-foot {min(s[3] for s in samples):.0f}')
        if stuck: errs.append(f'{pet}/{box_h}: frozen mid-air {stuck}x')
        if high > 2: errs.append(f'{pet}/{box_h}: went to the top of the screen ({high} samples)')
        if inside > 3: errs.append(f'{pet}/{box_h}: stood inside the tall input box ({inside})')
        other.close(); pg.close()
    print(errs)
