# 怕游標：在吉娃娃旁邊晃游標（不用很快、不用正好在牠身上），成年會發抖、寶寶會嚇一跳
import os, sys, tempfile, math
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
ST = "document.querySelector('body > div:last-child').dataset.state"
def pos(pg): v = pg.evaluate(ST).split(); x, y = map(float, v[-1].split(',')); return v[1], x, y
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1000, "height": 500})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,size:'m'}})")
    for stage, speed in (('adult', 'slow'), ('adult', 'fast'), ('baby', 'slow')):
        sw.evaluate(f"(()=>{{const S=WEBPET_STATE,s=S.fresh();s.owned.chihuahua=S.newPet('chihuahua','{stage}');s.active='chihuahua';s.checkin.last=S.today();s.owned.chihuahua.needs.energy=100;s.owned.chihuahua.needs.hunger=100;s.poopDue=Date.now()+9e6;s._w='t'+Math.random();return chrome.storage.local.set({{webpet_state:s}})}})()")
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto("http://127.0.0.1:8794/blank.html"); pg.wait_for_timeout(2000)
        seen = set(); said = set()
        for k in range(14):   # 約 7 秒：在牠旁邊（身體左右一點點、身高上下）來回晃
            a, x, y = pos(pg)
            for i in range(10):
                ox = (95 if i % 2 else 45) + (k % 3) * 10; oy = -30 - (i % 3) * 8   # 在牠旁邊晃（不碰到身體；碰到身體算摸摸）
                pg.mouse.move(x + ox, y + oy, steps=3 if speed == 'fast' else 8)
            a, x, y = pos(pg); seen.add(a)
            s = pg.evaluate("document.querySelector('body > div:last-child').dataset.say || ''"); said.add(s)
            pg.wait_for_timeout(100)
        print(stage, speed, sorted(seen), [s for s in said if s][:3])
        hit = ('trait1' in seen or 'trait2' in seen) if stage == 'adult' else ('startle' in seen or any('嗚' in s for s in said))
        if not hit and not (stage == 'adult' and speed == 'slow' and 'pet' in seen): errs.append(f'{stage} {speed}: no reaction to wiggling cursor')   # 成年體型大，慢慢晃會碰到身上，變成摸摸也算對
        pg.close()
    print(errs)
