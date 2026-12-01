# 行為稽核：每種「喜歡／怕」都實際觸發一次，看牠真的有反應（等最多 40 秒）
import os, sys, tempfile, time
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
SAY = "document.querySelector('body > div:last-child')?.dataset.say || ''"
CASES = [('chihuahua', 'cold', ['冷', '抖']), ('husky', 'cold', ['涼涼']), ('cow', 'grass', ['有草']), ('golden', 'water', ['水', '洗', '冷', '玩']),
         ('dachshund', 'food', ['好香']), ('cat_grey', 'animal', ['朋友']), ('british', 'music', ['好吵']), ('siamese', 'music', ['♪']), ('shiba', 'notfound', ['？'])]
if sys.argv[1:]: CASES = [c for c in CASES if c[0] in sys.argv[1:]]
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", "--autoplay-policy=no-user-gesture-required", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1000, "height": 600}, timezone_id="Asia/Taipei")
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,size:'m'}})")
    for pet, topic, want in CASES:
        sw.evaluate(f"(()=>{{const S=WEBPET_STATE,s=S.fresh();s.owned.{pet}=S.newPet('{pet}','adult');s.active='{pet}';s.checkin.last=S.today();const n=s.owned.{pet}.needs;n.energy=100;n.hunger=100;n.mood=80;n.clean=100;s.poopDue=Date.now()+9e6;s._w='t'+Math.random();return chrome.storage.local.set({{webpet_state:s}})}})()")
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(f"http://127.0.0.1:8794/real/topic_{topic}.html"); t0 = time.time(); said = []
        while time.time() - t0 < 40:
            s = pg.evaluate(SAY)
            if s and (not said or said[-1] != s): said.append(s)
            if any(w in s for w in want): break
            pg.wait_for_timeout(300)
        ok = any(any(w in s for w in want) for s in said)
        print(f"{pet:10} {topic:9} {'OK ' + str(round(time.time() - t0)) + 's' if ok else 'X'}  {said[:4]}")
        if not ok: errs.append(f'{pet} on {topic} page: no reaction')
        pg.close()
    print(errs)
