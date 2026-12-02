# 原石分頁：選原石、敲開（槌子敲三下、裂開、跳出寶石），背包少一顆原石、多一顆寶石；寶箱開出三顆
import os, tempfile, io
from playwright.sync_api import sync_playwright
from PIL import Image
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 380, "height": 600})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker'); eid = sw.url.split('/')[2]
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=S.today();s.inv.rough_s=2;s.inv.rough_l=1;s.inv.orebox=1;s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e))); pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(900)
    pg.evaluate("goTab('dig')"); pg.wait_for_timeout(300)
    if not pg.locator('#dig-crack button').count(): errs.append('no link to the gem page from dig')
    pg.locator('#dig-crack button').click(); pg.wait_for_timeout(400)
    if pg.locator('#ex-gem').is_hidden(): errs.append('gem page not shown')
    stage = pg.locator('#gem-stage'); frames = [stage.screenshot()]
    pg.click('#gem-hit')
    for t in [150, 250, 300, 350, 300, 300, 200, 250, 400]:
        pg.wait_for_timeout(t); frames.append(stage.screenshot())
    pg.wait_for_timeout(1500)
    inv = sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>r.webpet_state.inv)")
    gems = sum(v for k, v in inv.items() if k.startswith('gem_')); print('after crack', inv.get('rough_s'), 'gems', gems, pg.locator('#gem-out').inner_text())
    if inv.get('rough_s') != 1 or gems != 1: errs.append('crack did not change inventory')
    pg.locator('#gem-pick button[data-k="orebox"]').click(); pg.click('#gem-hit'); pg.wait_for_timeout(1300); frames.append(stage.screenshot()); pg.wait_for_timeout(1800)
    inv = sw.evaluate("chrome.storage.local.get('webpet_state').then(r=>r.webpet_state.inv)")
    gems = sum(v for k, v in inv.items() if k.startswith('gem_')); print('after box', gems)
    if gems != 4: errs.append('box did not give three gems')
    pg.screenshot(path='out/gem_page.png')
    # 敲光：剩下的原石全部敲掉，動畫播完後只剩「沒有原石」那塊，不留結果文字、不留小圖示
    for _ in range(4):
        if not pg.locator('#gem-pick button').count(): break
        pg.locator('#gem-pick button').first.click(); pg.click('#gem-hit'); pg.wait_for_timeout(4200)
    vis = pg.evaluate("['gem-empty','gem-stage','gem-pick','gem-hit','gem-out'].filter(id=>!document.getElementById(id).hidden)")
    print('after all', vis, repr(pg.locator('#gem-out').inner_text()))
    if vis != ['gem-empty']: errs.append('leftovers after the last stone: ' + str(vis))
    pg.screenshot(path='out/gem_empty.png')
    ims = [Image.open(io.BytesIO(b)) for b in frames]; w, h = ims[0].size
    sh = Image.new('RGB', (w * 4, h * ((len(ims) + 3) // 4)), 'white')
    for i, im in enumerate(ims): sh.paste(im, ((i % 4) * w, (i // 4) * h))
    sh.save('out/gem_frames.png')
    print(errs)
