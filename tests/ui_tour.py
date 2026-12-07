# 每一頁截圖（新手什麼都沒有／玩一陣子什麼都有），用來檢查 UI 細節
import os, sys, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
PAGES = ['pets', 'bag', 'shop', 'market', 'farm', 'tank', 'craft', 'dig', 'gem', 'fish', 'trip', 'focus', 'todo', 'dex', 'book', 'ach']
RICH = """(()=>{const S=WEBPET_STATE,W=WEBPET_WORLD,s=S.fresh();
for(const id of ['shiba','hen','cat_grey']) s.owned[id]=S.newPet(id,'adult'); s.active='shiba'; s.checkin.last=S.today(); s.coins=4321;
Object.assign(s.inv,{meat:5,corn:7,carrot:3,egg:4,milk:2,rough_s:2,rough_l:1,gem_quartz:2,seed_corn:3,seed_rice:2,hay:9,twig:6,stone:12,ore:4,ingot:2,fishfood:3});
s._w='t'; return chrome.storage.local.set({webpet_state:s})})()"""
POOR = """(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.shiba=S.newPet('shiba','adult');s.active='shiba';s.checkin.last=S.today();s.coins=217;s._w='t';return chrome.storage.local.set({webpet_state:s})})()"""
only = sys.argv[1:] or None
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 380, "height": 600}, device_scale_factor=2)
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker'); eid = sw.url.split('/')[2]
    for tag, js in (('poor', POOR), ('rich', RICH)):
        try: sw.evaluate(js)
        except Exception as e: errs.append(f'{tag} setup {e}'); continue
        pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(900)
        for name in PAGES:
            if only and name not in only: continue
            pg.evaluate(f"goTab('{name}')"); pg.wait_for_timeout(350)
            pg.screenshot(path=f'out/tour/{tag}_{name}.png', full_page=True)
        pg.close()
    print(errs)
