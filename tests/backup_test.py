import os, tempfile, json
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False, accept_downloads=True,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 900})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.active='cat_grey';s.coins=777;s.checkin.last=S.today();s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(700); pg.evaluate("goTab('settings')"); pg.wait_for_timeout(300)
    with pg.expect_download() as dl: pg.click('#bk-export')
    path = dl.value.path(); d = json.load(open(path)); print('export', d['app'], d['state']['coins'], dl.value.suggested_filename)
    d['state']['coins'] = 4242; bk = os.path.join(tempfile.mkdtemp(), 'bk.json'); json.dump(d, open(bk, 'w'))
    pg.on('dialog', lambda dg: dg.accept())
    pg.set_input_files('#bk-import', bk); pg.wait_for_timeout(1500)
    print('after import coins', pg.evaluate('st.coins'), errs)
    pg.screenshot(path='out/backup.png', clip={'x':0,'y':500,'width':404,'height':400})
