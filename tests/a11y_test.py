import os, tempfile, json
from playwright.sync_api import sync_playwright
ext = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "extension"); errs = []
JS = """() => {
 const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden'; };
 const name = (e) => (e.getAttribute('aria-label') || e.title || e.textContent || e.querySelector('img[alt]')?.alt || '').trim();
 const out = [];
 for (const e of document.querySelectorAll('button, [role=button], a[href], input, select, [tabindex]')) {
   if (!vis(e) || e.closest('[hidden]')) continue;
   if (e.tabIndex < 0 && !e.matches('button,input,select,a')) out.push(['notab', e.className, name(e).slice(0,20)]);
   if (!name(e) && !(e.labels && e.labels.length) && !e.closest('label')) out.push(['noname', e.tagName, e.id, e.className]);
 }
 // clickable divs without keyboard
 for (const e of document.querySelectorAll('div,li,span,img,canvas')) {
   if (!vis(e)) continue;
   if ((e.onclick || e.dataset.go || e.dataset.goto) && e.tabIndex < 0) out.push(['clickdiv', e.tagName, e.className]);
 }
 return out;
}"""
with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(tempfile.mkdtemp(), executable_path="/usr/bin/google-chrome", headless=False,
        args=["--headless=new", "--no-sandbox", f"--disable-extensions-except={ext}", f"--load-extension={ext}"], viewport={"width": 404, "height": 900})
    sw = ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker')
    eid = sw.url.split('/')[2]
    sw.evaluate("(()=>{const S=WEBPET_STATE,s=S.fresh();s.owned.cat_grey=S.newPet('cat_grey','adult');s.owned.hen=S.newPet('hen','adult');s.active='cat_grey';s.checkin.last=S.today();s.inv.tank=1;s.inv.carrot=3;s.coins=2000;return chrome.storage.local.set({webpet_state:s})})()")
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f"chrome-extension://{eid}/popup.html"); pg.wait_for_timeout(800)
    tabs = ['pets','focus'] + pg.evaluate("Object.values(GROUPS).flat().map(x=>x[0])")
    print('tabs', tabs)
    seen = {}
    for t in tabs:
        try: pg.evaluate(f"goTab({json.dumps(t)})")
        except Exception as e: continue
        pg.wait_for_timeout(250)
        for r in pg.evaluate(JS): seen.setdefault(json.dumps(r, ensure_ascii=False), t)
        print(t, pg.evaluate("(()=>{const p=[...document.querySelectorAll('section,.panel')].find(e=>e.offsetParent&&e.id);const f=[...document.querySelectorAll('button,[tabindex],input,select,a[href]')].filter(e=>e.offsetParent&&e.tabIndex>=0).length;const c=[...document.querySelectorAll('canvas')].filter(e=>e.offsetParent).map(e=>e.id+':'+e.tabIndex);return [f,c]})()"))
    for k, v in seen.items(): print(v, k)
    # focus ring
    pg.evaluate("goTab('pets')"); pg.wait_for_timeout(200)
    pg.keyboard.press('Tab'); pg.keyboard.press('Tab'); pg.keyboard.press('Tab')
    print('focus', pg.evaluate("(()=>{const e=document.activeElement;const c=getComputedStyle(e);return [e.tagName,e.className,c.outlineStyle,c.outlineWidth,c.boxShadow.slice(0,40)]})()"))
    pg.screenshot(path='out/a11y_focus.png', clip={'x':0,'y':0,'width':404,'height':200})
    pg.evaluate("goTab('dig')"); pg.wait_for_timeout(300); pg.focus('#dig-cv'); pg.keyboard.press('Enter'); pg.keyboard.press('ArrowDown'); pg.keyboard.press('Enter'); pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    print('dig by keys', pg.evaluate("st.explore.grid.filter(c=>c.open).length"))
    pg.screenshot(path='out/a11y_dig.png', clip={'x':0,'y':80,'width':404,'height':380})
    print(errs)
