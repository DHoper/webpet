"""舊存檔：拿掉後來才加的欄位，打開小視窗每頁、網頁，不能出錯。"""
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
with sync_playwright() as p:
    c = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 900})
    sw = c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker'); eid = sw.url.split('/')[2]
    sw.evaluate("""(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.owned.shiba=S.newPet('shiba','adult');s.active='cat_grey';
      for (const k of ['farm','explore','market','weekly','friends','buyer','derby','angle','gear','special']) delete s[k];
      delete s.fish.decor; delete s.fish.decorOwned; for (const p of Object.values(s.owned)) { delete p.home; delete p.nick; delete p.born; }
      s.stats={pets:3};s._w='t';return chrome.storage.local.set({webpet_state:s})})()""")
    pg = c.new_page(); pg.on('pageerror', lambda e: errs.append('popup: ' + str(e))); pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(800)
    for t in ['pets','bag','shop','farm','tank','craft','dig','fish','trip','dex','book','ach','focus','todo','settings']:
        pg.evaluate(f"goTab('{t}')"); pg.wait_for_timeout(150)
    w = c.new_page(); w.on('pageerror', lambda e: errs.append('page: ' + str(e))); w.on('console', lambda m: errs.append('page: ' + m.text) if m.type in ('error', 'warning') and '404' not in m.text else None)
    w.goto("http://127.0.0.1:8794/tricks.html"); w.wait_for_timeout(4000)
    print('ERR', errs)
