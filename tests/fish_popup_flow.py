"""照使用者的操作：網頁開著 → 打開小視窗 → 探索/釣魚 → 按「去池塘」→ 網頁上要出現池塘。
小視窗在測試裡是一個分頁，所以把 chrome.tabs.query 指到那個網頁分頁（真的小視窗查到的就是它）。"""
import os, tempfile, sys
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension")
LATE = len(sys.argv) > 1   # 先開網頁、之後才裝擴充功能（舊分頁沒有寵物程式）
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 1100, "height": 700})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    sw.evaluate("(()=>{const s=WEBPET_STATE.fresh();s.owned.cat_grey=WEBPET_STATE.newPet('cat_grey','adult');s.active='cat_grey';s.checkin.last=WEBPET_STATE.today();s._w='t';return chrome.storage.local.set({webpet_state:s})})()")
    page = ctx.new_page(); errs = []
    page.on('pageerror', lambda e: errs.append('page:' + str(e))); page.on('console', lambda m: errs.append('pagecon:' + m.text) if m.type == 'error' else None)
    page.goto("http://127.0.0.1:8794/page.html"); page.wait_for_timeout(2500)
    tid = sw.evaluate("chrome.tabs.query({}).then(ts=>ts.find(t=>(t.url||'').includes('8794')).id)")
    pop = ctx.new_page()
    pop.on('pageerror', lambda e: errs.append('pop:' + str(e))); pop.on('console', lambda m: errs.append('popcon:' + m.text) if m.type == 'error' else None)
    pop.add_init_script(f"const _q=chrome.tabs.query.bind(chrome.tabs);chrome.tabs.query=(q)=>q&&q.active?chrome.tabs.get({tid}).then(t=>[t]):_q(q);window.close=()=>console.log('CLOSED');")
    pop.on('console', lambda m: errs.append('popclose') if m.text == 'CLOSED' else None)
    pop.goto(f"chrome-extension://{eid}/popup.html"); pop.wait_for_timeout(800)
    pop.click('.tabs [data-tab="explore"]'); pop.wait_for_timeout(200)
    pop.click('#subtabs [data-sub="fish"]'); pop.wait_for_timeout(300)
    print('ping:', pop.evaluate(f"chrome.tabs.sendMessage({tid},{{type:'ping'}}).then(r=>JSON.stringify(r)).catch(e=>'ERR '+e.message)"))
    print('btns:', pop.evaluate("[...document.querySelectorAll('[data-where]')].map(b=>b.outerHTML.slice(0,80)+' vis='+(b.offsetParent!==null))"))
    pop.evaluate("window.__log=[];window.close=()=>__log.push('CLOSE')")
    pop.click('[data-where="pond"]'); pop.wait_for_timeout(1500)
    print('LOG', pop.evaluate("JSON.stringify(__log)"))
    toast = pop.evaluate("document.querySelector('.toast')?.textContent || ''")
    page.bring_to_front(); page.wait_for_timeout(800)
    has = page.evaluate("document.querySelector('body > div:last-child').dataset.state")
    page.screenshot(path='out/fish_flow.png')
    print('toast:', toast, '| pet state:', has, '| errs:', errs)
