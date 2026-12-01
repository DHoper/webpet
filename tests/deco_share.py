import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 380, "height": 600})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();for(const id of ['shiba','cat_grey','redpanda','capy'])s.owned[id]=S.newPet(id,'adult');s.owned.shiba.nick='阿柴';s.active='shiba';s.checkin.last=S.today();return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(800)
    pg.click('#card-share'); pg.wait_for_timeout(1500)
    pg.screenshot(path='out/deco_modal.png')
    shots = []
    for i, (bg, fr, sts) in enumerate([('beach', 'wood', ['heart', 'star']), ('night', 'night', ['crown', 'note', 'star']), ('sakura', 'candy', ['bow', 'daisy', 'heart']), ('snow', 'mint', ['paw']), ('autumn', 'gold', ['crown', 'rainbow']), ('room', 'ink', ['paw', 'heart', 'note'])]):
        pg.evaluate(f"(async()=>{{st.shareDeco={{bg:'{bg}',frame:'{fr}',stickers:{sts}}};await drawShare();}})()"); pg.wait_for_timeout(900)
        pg.evaluate("(async()=>{const b=shareBlob;const u=await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)});window._u=u})()"); pg.wait_for_timeout(300)
        import base64
        data = pg.evaluate("window._u").split(',')[1]; open(f'out/deco_{i}.png', 'wb').write(base64.b64decode(data)); shots.append(f'out/deco_{i}.png')
    print(errs)
    from PIL import Image
    ims = [Image.open(x).resize((360, 360)) for x in shots]
    o = Image.new('RGB', (1080, 720), 'white')
    for k, im in enumerate(ims): o.paste(im, ((k % 3) * 360, (k // 3) * 360))
    o.save('out/deco_sheet.png')
