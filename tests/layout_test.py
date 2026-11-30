import os, tempfile, time
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
ST = "document.querySelector('body > div:last-child').dataset.state"
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1000, "height": 640})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=S.today();s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:8794/layouts.html"); pg.wait_for_timeout(2500)
    samples = []
    for i in range(20): samples.append(pg.evaluate(ST)); pg.wait_for_timeout(300)
    print('bottom bar', samples[-3:])
    pg.screenshot(path='out/layout_bottom.png')
    # resize narrow
    pg.set_viewport_size({'width': 380, 'height': 640}); pg.wait_for_timeout(1500)
    print('narrow', [pg.evaluate(ST) for _ in range(3)])
    pg.screenshot(path='out/layout_narrow.png')
    pg.set_viewport_size({'width': 1000, 'height': 360}); pg.wait_for_timeout(1500)
    print('short', pg.evaluate(ST))
    pg.set_viewport_size({'width': 1000, 'height': 640}); pg.wait_for_timeout(500)
    # fullscreen video
    pg.evaluate("document.getElementById('v').requestFullscreen().catch(e=>console.log('fs fail',e))"); pg.wait_for_timeout(800)
    print('fullscreen', pg.evaluate("!!document.fullscreenElement"), pg.evaluate(ST))
    pg.evaluate("document.exitFullscreen&&document.fullscreenElement&&document.exitFullscreen()"); pg.wait_for_timeout(800)
    print('after fs', pg.evaluate(ST))
    # scroll
    pg.mouse.wheel(0, 1500); pg.wait_for_timeout(800); print('scrolled', pg.evaluate(ST))
    pg.evaluate("document.querySelector('.bottom').remove()"); pg.wait_for_timeout(1600)
    print('bar removed', pg.evaluate(ST))
    print(errs)
