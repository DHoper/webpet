import os
import tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs=[]
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome"), headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 900})
    sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    for label, setup in [('新手', "s.owned.capy=S.newPet('capy','baby');s.active='capy';"),
                         ('老手', "for(const id of WEBPET_READY)s.owned[id]=S.newPet(id,'adult');s.active='hen';s.coins=99999;s.inv.egg=3;s.inv.tank=1;S.incubate(s);for(const sp of Object.keys(WEBPET_FISH))S.catchFish(s,sp,WEBPET_FISH[sp].cm[1]);")]:
        sw.evaluate(f"(()=>{{const S=WEBPET_STATE;const s=S.fresh();{setup}s.checkin.last=S.today();s._w='t';return chrome.storage.local.set({{webpet_state:s}})}})()")
        pg = c.new_page(); pg.on('pageerror', lambda e, l=label: errs.append((l, str(e)))); pg.on('console', lambda m, l=label: errs.append((l, m.text)) if m.type == 'error' else None)
        pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(1200)
        G = {'bag': 'items', 'dex': 'items', 'book': 'items', 'shop': 'trade', 'market': 'trade', 'store': 'trade', 'farm': 'ranch', 'tank': 'ranch', 'craft': 'ranch', 'dig': 'explore', 'gem': 'explore', 'fish': 'explore', 'trip': 'explore', 'focus': 'task', 'todo': 'task', 'ach': 'task'}
        for tab in ['pets', 'bag', 'dex', 'book', 'shop', 'market', 'store', 'farm', 'tank', 'craft', 'dig', 'fish', 'trip', 'focus', 'todo', 'ach', 'settings']:
            if tab == 'settings': pg.click('#open-settings')
            elif tab == 'pets': pg.click(f'.tabs [data-tab="{tab}"]')
            else:   # 子分頁：先點大分類再點子分頁，跟使用者一樣
                pg.click(f'.tabs [data-tab="{G[tab]}"]'); pg.wait_for_timeout(150)
                pg.click(f'#subtabs [data-sub="{tab}"]')
            pg.wait_for_timeout(500)
            pg.screenshot(path=f'out/pa_{label}_{tab}.png', full_page=True)
            if tab == 'craft':
                pg.click('[data-mode="forge"]'); pg.wait_for_timeout(300); pg.screenshot(path=f'out/pa_{label}_forge.png', full_page=True)
            if tab == 'farm':  # 種子工具：選種子的地方要出來
                pg.click('[data-tool="seed"]'); pg.wait_for_timeout(200)
        # 老手：把每條魚的按鈕都點一下
        if label == '老手':
            pg.evaluate("goTab('fish')"); pg.wait_for_timeout(300)
            for i in range(6):
                b = pg.locator('#bucket li .acts button:not([disabled]):not([aria-disabled="true"])').first
                if b.count(): b.click(); pg.wait_for_timeout(150)
            pg.evaluate("goTab('bag')"); pg.wait_for_timeout(300)
            pg.screenshot(path=f'out/pa_{label}_bag2.png', full_page=True)
        pg.close()
    print('ERR', errs)
