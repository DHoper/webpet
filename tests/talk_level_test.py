# 話量：安靜時平常的碎念不講、碰牠之後會回話、提醒照講；多話時照常講
import os, tempfile
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
SEND = "(m)=>chrome.tabs.query({active:true}).then(([t])=>chrome.tabs.sendMessage(t.id,m))"
SAY = "document.querySelector('body > div:last-child').dataset.say || ''"
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 900, "height": 500})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.shiba=S.newPet('shiba','adult');s.active='shiba';s.checkin.last=S.today();s.poopDue=Date.now()+9e6;s._w='t';return Promise.all([chrome.storage.local.set({webpet_state:s}),chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,talk:'quiet'}})])})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto("http://127.0.0.1:8794/blank.html"); pg.wait_for_timeout(9500)   # 進來時的簽到、打招呼過了 8 秒的回話時間
    pg.bring_to_front()
    sw.evaluate(SEND, {'type': 'cheer'}); pg.wait_for_timeout(300)
    quiet = pg.evaluate(SAY); print('quiet cheer:', repr(quiet))
    if quiet: errs.append('quiet mode still chattered')
    sw.evaluate(SEND, {'type': 'remind', 'kind': 'water'}); pg.wait_for_timeout(300)
    rem = pg.evaluate(SAY); print('quiet remind:', repr(rem))
    if not rem: errs.append('quiet mode dropped a reminder')
    pg.wait_for_timeout(4800)
    sw.evaluate(SEND, {'type': 'care', 'action': 'sleep'}); pg.wait_for_timeout(200)   # 從小視窗叫牠做事＝碰過牠
    sw.evaluate(SEND, {'type': 'care', 'action': 'sleep'}); pg.wait_for_timeout(300)
    sw.evaluate(SEND, {'type': 'cheer'}); pg.wait_for_timeout(300)
    after = pg.evaluate(SAY); print('after touch:', repr(after))
    if not after: errs.append('quiet mode did not answer right after you touched it')
    sw.evaluate("chrome.storage.sync.set({webpet_settings:{...WEBPET_DEFAULTS,talk:'more'}})"); pg.wait_for_timeout(9000)
    sw.evaluate(SEND, {'type': 'cheer'}); pg.wait_for_timeout(300)
    more = pg.evaluate(SAY); print('more:', repr(more))
    if not more: errs.append('more mode did not talk')
print('ERR', errs)
