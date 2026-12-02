# 不能做的事要說為什麼：沒種子點田、沒東西可收／可澆、錢不夠按購買、材料不夠按做、魚缸沒魚按餵魚
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 380, "height": 600})
    sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker'); eid = sw.url.split('/')[2]
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.shiba=S.newPet('shiba','adult');s.active='shiba';s.coins=3;s.checkin.last=S.today();s.inv={};s.inv.tank=1;WEBPET_WORLD.ensure(s);while(s.farm.plots.length<6)s.farm.plots.push({crop:null,stage:0,grown:0,wetUntil:0,last:0,fert:false});s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = c.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(900)
    def toast_after(fn):
        pg.evaluate("document.querySelectorAll('.toast').forEach(t=>t.remove())"); fn(); pg.wait_for_timeout(250)
        return pg.evaluate("(document.querySelector('.toast span')||document.querySelector('.toast'))?.textContent||''")
    pg.evaluate("goTab('farm')"); pg.wait_for_timeout(900)
    cv = pg.locator('.fs-stage canvas'); b = cv.bounding_box()
    t1 = toast_after(lambda: pg.mouse.click(b['x'] + 60, b['y'] + 232)); print('tap plot without seeds:', t1)
    if '種子' not in t1: errs.append(f'no hint when planting without seeds ({t1!r})')
    if pg.locator('[data-go="harvest"]').is_visible():   # 沒東西可收時按鈕可能直接不顯示
        t2 = toast_after(lambda: pg.click('[data-go="harvest"]')); print('harvest all with nothing ready:', t2)
        if not t2 or t2.strip() == '收成': errs.append(f'harvest-all with nothing ready said {t2!r}')
    else: print('harvest-all hidden when nothing is ready')
    pg.evaluate("goTab('shop')"); pg.wait_for_timeout(400); print('shop', pg.evaluate("[document.querySelectorAll('#shop [aria-disabled]').length, getComputedStyle(document.getElementById('shop')).display, document.querySelector('#shop button')?.getBoundingClientRect().top]"))
    t3 = toast_after(lambda: pg.locator('#shop button[aria-disabled="true"]:visible').first.click(force=True)); print('buy without coins:', t3)
    if '小魚乾' not in t3 and '等級' not in t3 and '已經' not in t3: errs.append(f'locked buy button said nothing ({t3!r})')
    pg.evaluate("goTab('craft')"); pg.wait_for_timeout(400)
    t4 = toast_after(lambda: pg.locator('button[aria-disabled="true"]:visible').first.click(force=True)); print('craft without ingredients:', t4)
    if not t4: errs.append('locked craft button said nothing')
    pg.evaluate("goTab('tank')"); pg.wait_for_timeout(400)
    t5 = toast_after(lambda: pg.click('#tank-feed', force=True)); print('feed an empty tank:', t5)
    if '魚' not in t5: errs.append(f'empty tank feed said nothing ({t5!r})')
    # 領養：點動物先看說明卡，不會直接買；按卡片上的「領養」才買
    pg.evaluate("st.coins=1000;save();render()"); pg.evaluate("goTab('pets')"); pg.wait_for_timeout(400)
    if not pg.locator('#adopt button').first.is_visible(): pg.click('.adopt-tg'); pg.wait_for_timeout(200)
    n0 = pg.evaluate("Object.keys(st.owned).length"); pg.locator('#adopt button').first.click(); pg.wait_for_timeout(300)
    if pg.evaluate("Object.keys(st.owned).length") != n0: errs.append('tapping an animal adopted it right away')
    if not pg.locator('.sheet .sheet-act').count(): errs.append('no animal card with an adopt button')
    else:
        pg.click('.sheet .sheet-act'); pg.wait_for_timeout(300)
        if pg.evaluate("Object.keys(st.owned).length") != n0 + 1: errs.append('adopt button in the card did not adopt')
    print(errs)
