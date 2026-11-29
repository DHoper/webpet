"""每隻可玩的動物（寶寶、成年）各跑一段時間，隨機互動，找錯誤、卡住、跑出畫面。
usage: soak.py [秒數/隻] [只測哪些 id,逗號分隔]"""
import os
import tempfile, json, random, sys, time
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension")
SEC = float(sys.argv[1]) if len(sys.argv) > 1 else 30
ONLY = sys.argv[2].split(',') if len(sys.argv) > 2 else None
LOOPS = {'walk', 'run', 'idle', 'sitidle', 'sleeploop', 'held', 'look', 'pet', 'tumble', 'knead', 'drink', 'eat'}
problems = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 700})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    ready = sw.evaluate("WEBPET_READY")
    for pid in ready:
        if ONLY and pid not in ONLY: continue
        for stage in ('baby', 'adult'):
            sw.evaluate(f"""(()=>{{const s=WEBPET_STATE.fresh();s.owned['{pid}']=WEBPET_STATE.newPet('{pid}','{stage}');s.active='{pid}';s.coins=900;
              s.inv.ball=1;WEBPET_STATE.place(s,'ball',0.5);s.checkin.last=WEBPET_STATE.today();s.poopDue=Date.now()+8000;s._w='t';return chrome.storage.local.set({{webpet_state:s}})}})()""")
            pg = ctx.new_page()
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e) + " @ " + (e.stack or "")[:400]))
            pg.on('console', lambda m: errs.append(m.text) if m.type in ('error', 'warning') and 'favicon' not in m.text and '404' not in m.text else None)
            pg.goto("http://127.0.0.1:8794/page.html"); pg.wait_for_timeout(2000)
            tag = f"{pid}/{stage}"
            def st():
                try: return pg.evaluate("document.querySelector('body > div:last-child').dataset.state")
                except Exception: return None
            seen = set(); last = None; since = time.time(); off = 0; t0 = time.time(); nextAct = time.time() + 2
            while time.time() - t0 < SEC:
                s = st()
                if not s: problems.append((tag, 'no pet element')); break
                mode, anim, xy = s.split(); x, y = map(int, xy.split(','))
                seen.add(anim)
                key = (mode, anim)
                if key != last: last = key; since = time.time()
                elif anim not in LOOPS and mode != 'hidden' and time.time() - since > 20: problems.append((tag, f'stuck {mode} {anim} 20s')); since = time.time()
                if mode in ('free', 'air') and (x < -80 or x > 1180 or y < -10 or y > 720):
                    off += 1
                    if off == 8: problems.append((tag, f'off-screen {s}'))
                else: off = 0
                if time.time() > nextAct and mode == 'free':
                    nextAct = time.time() + random.uniform(2.5, 5)
                    a = random.choice(['rub', 'feed', 'bath', 'grab', 'fling', 'none', 'none'])
                    cy = y - 20
                    if a == 'rub':
                        pg.mouse.move(x - 12, cy)
                        for _ in range(8): pg.mouse.move(x + 12, cy, steps=3); pg.mouse.move(x - 12, cy, steps=3)
                        pg.mouse.move(5, 5)
                    elif a in ('feed', 'bath'):
                        pg.mouse.click(x, cy, button='right'); pg.wait_for_timeout(250)
                        if a == 'bath':
                            for _ in range(3): pg.keyboard.press('Tab')
                        pg.keyboard.press('Enter'); pg.wait_for_timeout(200)
                        if a == 'feed': pg.mouse.click(random.randint(100, 1000), 690)
                        else:
                            for _ in range(25):
                                s2 = st(); x2 = int(s2.split()[2].split(',')[0])
                                pg.mouse.move(x2 + 14, cy, steps=2); pg.mouse.move(x2 - 14, cy, steps=2)
                            pg.keyboard.press('Escape')
                    elif a == 'grab':
                        pg.mouse.move(x, cy); pg.mouse.down()
                        for i in range(8): pg.mouse.move(x + i * 6, cy - i * 12); pg.wait_for_timeout(30)
                        pg.wait_for_timeout(150); pg.mouse.up()
                    elif a == 'fling':
                        pg.mouse.move(x, cy); pg.mouse.down()
                        for i in range(4): pg.mouse.move(x + i * 10, cy - 30); pg.wait_for_timeout(30)
                        d = 1 if random.random() < 0.5 else -1
                        for i in range(5): pg.mouse.move(x + d * (40 + i * 140), cy - 80); pg.wait_for_timeout(16)
                        pg.mouse.up()
                pg.wait_for_timeout(250)
            if errs: problems.append((tag, 'errors: ' + ' | '.join(set(errs))[:400]))
            print(tag, 'anims', len(seen), sorted(seen)[:30], flush=True)
            pg.close()
    ctx.close()
print('PROBLEMS', len(problems))
for pr in problems: print(' ', pr)
