# 分享：每種分享卡都畫得出來（寵物、全家福、這週、魚、寶石、化石、成就），分享頁、社群按鈕
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 600, "height": 900})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();for(const id of ['shiba','cat_grey','hen','cow','capy','rabbit','redpanda','penguin'])s.owned[id]=S.newPet(id,'adult');s.owned.shiba.nick='阿柴';s.active='shiba';s.checkin.last=S.today();WEBPET_WORLD.ensure(s);const e=WEBPET_EXPLORE.ensure(s);e.found.fo_ammonite=Date.now();e.found.gem_ruby=Date.now();s.fish.dex.fi10={n:1,best:52,first:Date.now()};s.stats.pets=321;s.stats.caught=40;s.stats.deepest=4;s.stats.minutes=900;return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    shots = []
    for i, h in enumerate(['kind=pet', 'kind=family', 'kind=week', 'kind=fish&sp=fi10', 'kind=find&k=fo_ammonite', 'kind=find&k=gem_ruby']):
        pg.goto(f"chrome-extension://{eid}/share.html#{h}"); pg.reload(); pg.wait_for_timeout(1500)
        ok = pg.evaluate("document.getElementById('share-img').naturalWidth")
        if ok != 1080: errs.append(f'{h} not drawn')
        pg.locator('#share-img').screenshot(path=f'out/share_{i}.png'); shots.append(f'out/share_{i}.png')
    print('buttons', pg.evaluate("[...document.querySelectorAll('#share-to button')].map(b=>b.textContent+(b.hidden?'(h)':''))"))
    # 小視窗：寵物分享 → 視窗裡有社群按鈕
    pp = ctx.new_page(); pp.on('pageerror', lambda e: errs.append(str(e)))
    pp.goto(f"chrome-extension://{eid}/popup.html"); pp.wait_for_timeout(800)
    while pp.locator('.sheet button:has-text("好")').count(): pp.locator('.sheet button:has-text("好")').first.click(); pp.wait_for_timeout(200)   # 打開時補解鎖的成就卡
    pp.click('#card-share'); pp.wait_for_timeout(1500)
    print('popup modal', pp.evaluate("!document.getElementById('share-modal').hidden"), pp.evaluate("document.querySelectorAll('#share-to button').length"))
    pp.screenshot(path='out/share_modal.png')
    print(errs)
    from PIL import Image
    ims = [Image.open(x).resize((360, 360)) for x in shots]
    o = Image.new('RGB', (1080, 720), 'white')
    for k, im in enumerate(ims): o.paste(im, ((k % 3) * 360, (k // 3) * 360))
    o.save('out/share_sheet.png')
